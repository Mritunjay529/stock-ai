from pydantic import BaseModel, EmailStr


class UserSettingsResponse(BaseModel):
    name: str
    email: EmailStr
    login_email_notifications: bool


class UserSettingsUpdateRequest(BaseModel):
    login_email_notifications: bool
