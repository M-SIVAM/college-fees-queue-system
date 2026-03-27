from reportlab.lib.pagesizes import letter, A6
from reportlab.lib.units import inch
from reportlab.pdfgen import canvas
from reportlab.lib import colors
from io import BytesIO
import qrcode
from datetime import datetime


class ReceiptService:
    @staticmethod
    def generate_token_receipt(token_data: dict) -> BytesIO:
        """Generate a PDF receipt for a token"""
        buffer = BytesIO()
        c = canvas.Canvas(buffer, pagesize=A6)
        width, height = A6
        
        # Header
        c.setFont("Helvetica-Bold", 14)
        c.drawCentredString(width/2, height - 30, "COLLEGE FEE PAYMENT")
        c.drawCentredString(width/2, height - 45, "TOKEN RECEIPT")
        
        # Line
        c.setStrokeColor(colors.black)
        c.line(20, height - 55, width - 20, height - 55)
        
        # Token Number (Large)
        c.setFont("Helvetica-Bold", 36)
        c.drawCentredString(width/2, height - 100, f"#{token_data.get('token_number', 'N/A')}")
        
        # Details
        c.setFont("Helvetica", 10)
        y_position = height - 140
        
        details = [
            ("Register No:", token_data.get("student_register_number", "N/A")),
            ("Name:", token_data.get("student_name", "N/A")),
            ("Fee Amount:", f"₹{token_data.get('pending_fee_amount', 0):.2f}"),
            ("Date:", datetime.now().strftime("%Y-%m-%d")),
            ("Raised Time:", token_data.get("raised_time", "N/A")),
            ("Expected Time:", token_data.get("expected_service_time", "N/A")),
            ("Expiry Time:", token_data.get("expiry_time", "N/A")),
            ("Status:", token_data.get("status", "N/A"))
        ]
        
        for label, value in details:
            c.setFont("Helvetica-Bold", 9)
            c.drawString(20, y_position, label)
            c.setFont("Helvetica", 9)
            
            # Handle datetime objects
            if hasattr(value, 'strftime'):
                value = value.strftime("%H:%M:%S")
            
            c.drawString(90, y_position, str(value))
            y_position -= 15
        
        # Important Note
        c.setFont("Helvetica-Bold", 8)
        c.setFillColor(colors.red)
        c.drawCentredString(width/2, 50, "IMPORTANT:")
        c.setFillColor(colors.black)
        c.setFont("Helvetica", 7)
        c.drawCentredString(width/2, 40, "Please arrive when notified.")
        c.drawCentredString(width/2, 30, "You may be removed from queue if not present.")
        
        # Footer
        c.setFont("Helvetica", 7)
        c.drawCentredString(width/2, 15, "Please keep this receipt for reference")
        
        c.save()
        buffer.seek(0)
        return buffer

    @staticmethod
    def generate_payment_receipt(token_data: dict, payment_data: dict) -> BytesIO:
        """Generate a PDF receipt after successful payment"""
        buffer = BytesIO()
        c = canvas.Canvas(buffer, pagesize=A6)
        width, height = A6
        
        # Header
        c.setFont("Helvetica-Bold", 14)
        c.drawCentredString(width/2, height - 30, "COLLEGE FEE PAYMENT")
        c.drawCentredString(width/2, height - 45, "PAYMENT RECEIPT")
        
        # Success Badge
        c.setFillColor(colors.green)
        c.setFont("Helvetica-Bold", 12)
        c.drawCentredString(width/2, height - 70, "✓ PAYMENT SUCCESSFUL")
        c.setFillColor(colors.black)
        
        # Line
        c.line(20, height - 80, width - 20, height - 80)
        
        # Details
        c.setFont("Helvetica", 10)
        y_position = height - 100
        
        details = [
            ("Receipt No:", payment_data.get("receipt_number", "N/A")),
            ("Token No:", str(token_data.get("token_number", "N/A"))),
            ("Register No:", token_data.get("student_register_number", "N/A")),
            ("Name:", token_data.get("student_name", "N/A")),
            ("Amount Paid:", f"₹{token_data.get('pending_fee_amount', 0):.2f}"),
            ("Payment Date:", datetime.now().strftime("%Y-%m-%d %H:%M:%S")),
            ("Counter:", payment_data.get("counter_number", "1"))
        ]
        
        for label, value in details:
            c.setFont("Helvetica-Bold", 9)
            c.drawString(20, y_position, label)
            c.setFont("Helvetica", 9)
            c.drawString(90, y_position, str(value))
            y_position -= 15
        
        # Footer
        c.setFont("Helvetica", 7)
        c.drawCentredString(width/2, 15, "Thank you for your payment!")
        
        c.save()
        buffer.seek(0)
        return buffer


receipt_service = ReceiptService()
