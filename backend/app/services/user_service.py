from datetime import UTC, datetime
from typing import Any

from bson import ObjectId
from motor.motor_asyncio import AsyncIOMotorDatabase
from pymongo.errors import DuplicateKeyError

from app.core.security import get_password_hash, verify_password


class UserService:
    def __init__(self, database: AsyncIOMotorDatabase) -> None:
        self.collection = database["users"]

    async def create_user(self, *, name: str, email: str, password: str) -> dict[str, Any]:
        normalized_email = email.strip().lower()
        now = datetime.now(UTC)
        document = {
            "name": name.strip(),
            "email": normalized_email,
            "password_hash": get_password_hash(password),
            "login_email_notifications": True,
            "created_at": now,
            "updated_at": now,
        }

        try:
            result = await self.collection.insert_one(document)
        except DuplicateKeyError as exc:
            raise ValueError("An account with this email already exists.") from exc

        document["_id"] = result.inserted_id
        return document

    async def get_user_by_email(self, email: str) -> dict[str, Any] | None:
        return await self.collection.find_one({"email": email.strip().lower()})

    async def verify_user(self, email: str, password: str) -> dict[str, Any] | None:
        user = await self.get_user_by_email(email)
        if user is None:
            return None
        if not verify_password(password, user["password_hash"]):
            return None
        return user

    async def update_settings(self, user_id: ObjectId, login_email_notifications: bool) -> dict[str, Any] | None:
        await self.collection.update_one(
            {"_id": user_id},
            {
                "$set": {
                    "login_email_notifications": login_email_notifications,
                    "updated_at": datetime.now(UTC),
                }
            },
        )
        return await self.collection.find_one({"_id": user_id})
