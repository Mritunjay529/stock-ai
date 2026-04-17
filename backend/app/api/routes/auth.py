from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.api.dependencies import get_current_user
from app.core.database import get_database
from app.core.security import create_access_token
from app.schemas.auth import AuthResponse, LoginRequest, SignupRequest
from app.schemas.user import UserSettingsResponse, UserSettingsUpdateRequest
from app.services.notification_service import NotificationService
from app.services.user_service import UserService

router = APIRouter(tags=["auth"])


@router.post("/signup", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
async def signup(
    payload: SignupRequest,
    database: Annotated[AsyncIOMotorDatabase, Depends(get_database)],
):
    service = UserService(database)
    try:
        user = await service.create_user(
            name=payload.name,
            email=payload.email,
            password=payload.password,
        )
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc

    access_token = create_access_token(subject=user["email"])
    return AuthResponse(
        access_token=access_token,
        email=user["email"],
        name=user["name"],
        login_notification_sent=False,
    )


@router.post("/login", response_model=AuthResponse)
async def login(
    payload: LoginRequest,
    database: Annotated[AsyncIOMotorDatabase, Depends(get_database)],
):
    service = UserService(database)
    user = await service.verify_user(payload.email, payload.password)
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )

    login_notification_sent = False
    if user.get("login_email_notifications", True):
        login_notification_sent = await NotificationService().send_login_notification(
            email=user["email"],
            name=user["name"],
        )

    access_token = create_access_token(subject=user["email"])
    return AuthResponse(
        access_token=access_token,
        email=user["email"],
        name=user["name"],
        login_notification_sent=login_notification_sent,
    )


@router.get("/settings", response_model=UserSettingsResponse)
async def get_settings(current_user: Annotated[dict, Depends(get_current_user)]):
    return UserSettingsResponse(
        name=current_user["name"],
        email=current_user["email"],
        login_email_notifications=bool(current_user.get("login_email_notifications", True)),
    )


@router.put("/settings", response_model=UserSettingsResponse)
async def update_settings(
    payload: UserSettingsUpdateRequest,
    current_user: Annotated[dict, Depends(get_current_user)],
    database: Annotated[AsyncIOMotorDatabase, Depends(get_database)],
):
    updated_user = await UserService(database).update_settings(
        current_user["_id"],
        payload.login_email_notifications,
    )
    if updated_user is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found.")

    return UserSettingsResponse(
        name=updated_user["name"],
        email=updated_user["email"],
        login_email_notifications=bool(updated_user.get("login_email_notifications", True)),
    )
