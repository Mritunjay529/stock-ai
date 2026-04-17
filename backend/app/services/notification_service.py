from app.core.config import get_settings


class NotificationService:
    async def send_login_notification(self, *, email: str, name: str) -> bool:
        settings = get_settings()
        smtp_ready = all(
            [
                settings.smtp_host,
                settings.smtp_username,
                settings.smtp_password,
                settings.smtp_from_email,
            ]
        )
        if not smtp_ready:
            return False

        # SMTP delivery can be added here without changing the auth route contract.
        return False
