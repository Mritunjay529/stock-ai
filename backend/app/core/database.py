from collections.abc import AsyncIterator

from motor.motor_asyncio import AsyncIOMotorClient, AsyncIOMotorDatabase

from app.core.config import get_settings


class MongoManager:
    def __init__(self) -> None:
        self.client: AsyncIOMotorClient | None = None
        self.database: AsyncIOMotorDatabase | None = None

    async def connect(self) -> None:
        settings = get_settings()
        self.client = AsyncIOMotorClient(
            settings.mongodb_uri,
            serverSelectionTimeoutMS=5000,
            connectTimeoutMS=5000,
            socketTimeoutMS=5000,
        )
        self.database = self.client[settings.mongodb_db_name]
        await self.database.command("ping")
        await self._ensure_indexes()

    async def disconnect(self) -> None:
        if self.client is not None:
            self.client.close()
        self.client = None
        self.database = None

    async def _ensure_indexes(self) -> None:
        if self.database is None:
            return

        await self.database.users.create_index("email", unique=True)
        await self.database.watchlists.create_index([("user_id", 1), ("symbol", 1)], unique=True)

    def get_database(self) -> AsyncIOMotorDatabase:
        if self.database is None:
            raise RuntimeError("Database has not been initialized.")
        return self.database


mongo_manager = MongoManager()


async def get_database() -> AsyncIterator[AsyncIOMotorDatabase]:
    yield mongo_manager.get_database()
