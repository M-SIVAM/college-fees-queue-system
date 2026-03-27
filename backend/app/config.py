from pydantic_settings import BaseSettings
from typing import Optional


class Settings(BaseSettings):
    mongodb_url: str = "mongodb://localhost:27017"
    database_name: str = "college_fees_queue"
    secret_key: str = "your-secret-key-here-change-in-production"
    algorithm: str = "HS256"
    access_token_expire_minutes: int = 30
    token_validity_minutes: int = 10  # Token validity window in minutes
    
    class Config:
        env_file = ".env"


settings = Settings()
