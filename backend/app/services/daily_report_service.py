from datetime import datetime, timedelta
from typing import Dict, List
from app.database import get_database
from app.models import DailyReportData, TokenStatus
import logging
from reportlab.lib.pagesizes import letter, A4
from reportlab.platypus import SimpleDocTemplate, Table, TableStyle, Paragraph, Spacer
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib import colors
from reportlab.lib.units import inch
from io import BytesIO

logger = logging.getLogger(__name__)

class DailyReportService:
    def __init__(self):
        pass
        
    async def get_daily_report_data(self, date: datetime) -> DailyReportData:
        """Generate daily report data for a specific date"""
        try:
            db = get_database()
            tokens_collection = db.tokens
            students_collection = db.students
            start_of_day = date.replace(hour=0, minute=0, second=0, microsecond=0)
            end_of_day = start_of_day + timedelta(days=1)
            
            # Get all tokens for the day
            tokens_cursor = tokens_collection.find({
                "raised_time": {
                    "$gte": start_of_day,
                    "$lt": end_of_day
                }
            })
            
            tokens = await tokens_cursor.to_list(length=None)
            
            # Calculate statistics
            total_tokens = len(tokens)
            completed_tokens = len([t for t in tokens if t.get("status") == TokenStatus.FINISHED])
            cancelled_tokens = len([t for t in tokens if t.get("status") == TokenStatus.CANCELLED])
            expired_tokens = len([t for t in tokens if t.get("status") == TokenStatus.EXPIRED])
            
            # Calculate total fees collected (only for completed tokens)
            total_fees = sum([t.get("pending_fee_amount", 0) for t in tokens if t.get("status") == TokenStatus.FINISHED])
            
            # Tokens by hour
            tokens_by_hour = {}
            for hour in range(9, 18):  # College hours 9 AM to 5 PM
                hour_key = f"{hour:02d}:00"
                tokens_by_hour[hour_key] = len([
                    t for t in tokens 
                    if t.get("raised_time").hour == hour
                ])
            
            # Department-wise statistics
            department_stats = {}
            for token in tokens:
                student_id = token.get("student_id")
                if student_id:
                    student = await students_collection.find_one({"_id": student_id})
                    if student:
                        dept = student.get("department", "Unknown")
                        if dept not in department_stats:
                            department_stats[dept] = {"total": 0, "completed": 0, "fees": 0}
                        department_stats[dept]["total"] += 1
                        if token.get("status") == TokenStatus.FINISHED:
                            department_stats[dept]["completed"] += 1
                            department_stats[dept]["fees"] += token.get("pending_fee_amount", 0)
            
            return DailyReportData(
                date=date.strftime("%Y-%m-%d"),
                total_tokens=total_tokens,
                completed_tokens=completed_tokens,
                cancelled_tokens=cancelled_tokens,
                expired_tokens=expired_tokens,
                total_fees_collected=total_fees,
                tokens_by_hour=tokens_by_hour,
                department_wise_stats=department_stats
            )
            
        except Exception as e:
            logger.error(f"Error generating daily report: {str(e)}")
            raise
    
    async def generate_pdf_report(self, date: datetime) -> BytesIO:
        """Generate PDF report for a specific date"""
        try:
            report_data = await self.get_daily_report_data(date)
            
            # Create PDF buffer
            buffer = BytesIO()
            doc = SimpleDocTemplate(buffer, pagesize=A4)
            styles = getSampleStyleSheet()
            story = []
            
            # Title
            title_style = ParagraphStyle(
                'CustomTitle',
                parent=styles['Heading1'],
                fontSize=18,
                spaceAfter=30,
                alignment=1  # Center alignment
            )
            story.append(Paragraph(f"Daily Report - {report_data.date}", title_style))
            story.append(Spacer(1, 20))
            
            # Summary statistics
            summary_data = [
                ['Metric', 'Value'],
                ['Total Tokens Raised', str(report_data.total_tokens)],
                ['Completed Tokens', str(report_data.completed_tokens)],
                ['Cancelled Tokens', str(report_data.cancelled_tokens)],
                ['Expired Tokens', str(report_data.expired_tokens)],
                ['Total Fees Collected', f"₹{report_data.total_fees_collected:,.2f}"]
            ]
            
            summary_table = Table(summary_data, colWidths=[3*inch, 2*inch])
            summary_table.setStyle(TableStyle([
                ('BACKGROUND', (0, 0), (-1, 0), colors.grey),
                ('TEXTCOLOR', (0, 0), (-1, 0), colors.whitesmoke),
                ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
                ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
                ('FONTSIZE', (0, 0), (-1, 0), 14),
                ('BOTTOMPADDING', (0, 0), (-1, 0), 12),
                ('BACKGROUND', (0, 1), (-1, -1), colors.beige),
                ('GRID', (0, 0), (-1, -1), 1, colors.black)
            ]))
            
            story.append(Paragraph("Summary Statistics", styles['Heading2']))
            story.append(summary_table)
            story.append(Spacer(1, 20))
            
            # Hourly breakdown
            hourly_data = [['Hour', 'Tokens Raised']]
            for hour, count in report_data.tokens_by_hour.items():
                hourly_data.append([hour, str(count)])
            
            hourly_table = Table(hourly_data, colWidths=[2*inch, 2*inch])
            hourly_table.setStyle(TableStyle([
                ('BACKGROUND', (0, 0), (-1, 0), colors.grey),
                ('TEXTCOLOR', (0, 0), (-1, 0), colors.whitesmoke),
                ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
                ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
                ('FONTSIZE', (0, 0), (-1, 0), 12),
                ('BOTTOMPADDING', (0, 0), (-1, 0), 12),
                ('BACKGROUND', (0, 1), (-1, -1), colors.beige),
                ('GRID', (0, 0), (-1, -1), 1, colors.black)
            ]))
            
            story.append(Paragraph("Hourly Breakdown", styles['Heading2']))
            story.append(hourly_table)
            story.append(Spacer(1, 20))
            
            # Department-wise statistics
            if report_data.department_wise_stats:
                dept_data = [['Department', 'Total Tokens', 'Completed', 'Fees Collected']]
                for dept, stats in report_data.department_wise_stats.items():
                    dept_data.append([
                        dept,
                        str(stats['total']),
                        str(stats['completed']),
                        f"₹{stats['fees']:,.2f}"
                    ])
                
                dept_table = Table(dept_data, colWidths=[2*inch, 1.5*inch, 1.5*inch, 1.5*inch])
                dept_table.setStyle(TableStyle([
                    ('BACKGROUND', (0, 0), (-1, 0), colors.grey),
                    ('TEXTCOLOR', (0, 0), (-1, 0), colors.whitesmoke),
                    ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
                    ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
                    ('FONTSIZE', (0, 0), (-1, 0), 10),
                    ('BOTTOMPADDING', (0, 0), (-1, 0), 12),
                    ('BACKGROUND', (0, 1), (-1, -1), colors.beige),
                    ('GRID', (0, 0), (-1, -1), 1, colors.black)
                ]))
                
                story.append(Paragraph("Department-wise Statistics", styles['Heading2']))
                story.append(dept_table)
            
            # Build PDF
            doc.build(story)
            buffer.seek(0)
            return buffer
            
        except Exception as e:
            logger.error(f"Error generating PDF report: {str(e)}")
            raise

# Create singleton instance
daily_report_service = DailyReportService()