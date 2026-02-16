from datetime import date, datetime
from calendar import monthrange

from fastapi import Depends, FastAPI, Form, HTTPException, Request, status
from fastapi.responses import HTMLResponse
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from sqlalchemy import select
from sqlalchemy.orm import Session

from .database import Base, engine, get_db
from .models import Reservation, User
from .schemas import ReservationCreate, ReservationOut, ReservationUpdate, Token, UserCreate, UserOut
from .security import create_access_token, decode_token, get_password_hash, verify_password

Base.metadata.create_all(bind=engine)

app = FastAPI(title="Hard Rock Ushuaia - Reservas")
app.mount("/static", StaticFiles(directory="static"), name="static")
templates = Jinja2Templates(directory="templates")
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/login")


def parse_permissions(raw_permissions: str) -> list[str]:
    return [permission.strip() for permission in raw_permissions.split(",") if permission.strip()]


def get_current_user(token: str = Depends(oauth2_scheme), db: Session = Depends(get_db)) -> User:
    payload = decode_token(token)
    if not payload or "sub" not in payload:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Token inválido")

    username = payload["sub"]
    user = db.scalar(select(User).where(User.username == username))
    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Usuario no encontrado")
    return user


def require_permission(required_permission: str):
    def dependency(current_user: User = Depends(get_current_user)):
        permissions = parse_permissions(current_user.permissions)
        if required_permission not in permissions:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="No tienes permisos suficientes")
        return current_user

    return dependency


@app.get("/", response_class=HTMLResponse)
def home(request: Request):
    return templates.TemplateResponse("index.html", {"request": request})


@app.post("/api/login", response_model=Token)
def login(form_data: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    user = db.scalar(select(User).where(User.username == form_data.username))
    if not user or not verify_password(form_data.password, user.hashed_password):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Usuario o contraseña inválidos")

    access_token = create_access_token({"sub": user.username})
    return {"access_token": access_token, "token_type": "bearer"}


@app.get("/api/me", response_model=UserOut)
def me(current_user: User = Depends(get_current_user)):
    return {
        "id": current_user.id,
        "username": current_user.username,
        "permissions": parse_permissions(current_user.permissions),
    }


@app.post("/api/users", response_model=UserOut)
def create_user(
    payload: UserCreate,
    _: User = Depends(require_permission("manage_users")),
    db: Session = Depends(get_db),
):
    existing = db.scalar(select(User).where(User.username == payload.username))
    if existing:
        raise HTTPException(status_code=400, detail="El usuario ya existe")

    user = User(
        username=payload.username,
        hashed_password=get_password_hash(payload.password),
        permissions=",".join(payload.permissions),
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return {"id": user.id, "username": user.username, "permissions": parse_permissions(user.permissions)}


@app.get("/api/users", response_model=list[UserOut])
def list_users(
    _: User = Depends(require_permission("manage_users")),
    db: Session = Depends(get_db),
):
    users = db.scalars(select(User).order_by(User.username)).all()
    return [{"id": user.id, "username": user.username, "permissions": parse_permissions(user.permissions)} for user in users]


@app.post("/api/bootstrap-admin")
def bootstrap_admin(
    username: str = Form(...),
    password: str = Form(...),
    db: Session = Depends(get_db),
):
    users_count = db.query(User).count()
    if users_count > 0:
        raise HTTPException(status_code=400, detail="Bootstrap no disponible. Ya existen usuarios.")

    admin = User(
        username=username,
        hashed_password=get_password_hash(password),
        permissions="view,create,edit,manage_users",
    )
    db.add(admin)
    db.commit()
    return {"message": "Usuario administrador creado"}


def get_date_range(view: str, date_value: date):
    if view == "day":
        return date_value, date_value
    if view == "month":
        last_day = monthrange(date_value.year, date_value.month)[1]
        return date(date_value.year, date_value.month, 1), date(date_value.year, date_value.month, last_day)
    if view == "year":
        return date(date_value.year, 1, 1), date(date_value.year, 12, 31)
    raise HTTPException(status_code=400, detail="Filtro inválido. Usa day, month o year")


@app.get("/api/reservations", response_model=list[ReservationOut])
def list_reservations(
    view: str = "day",
    reference_date: date = date.today(),
    _: User = Depends(require_permission("view")),
    db: Session = Depends(get_db),
):
    start_date, end_date = get_date_range(view, reference_date)
    rows = db.scalars(
        select(Reservation)
        .where(Reservation.date >= start_date)
        .where(Reservation.date <= end_date)
        .order_by(Reservation.date, Reservation.time)
    ).all()
    return rows


@app.post("/api/reservations", response_model=ReservationOut)
def create_reservation(
    payload: ReservationCreate,
    current_user: User = Depends(require_permission("create")),
    db: Session = Depends(get_db),
):
    reservation = Reservation(
        name=payload.name,
        date=payload.date,
        party_size=payload.party_size,
        time=payload.time,
        contact=payload.contact,
        observations=payload.observations,
        restaurant="Hard Rock Ushuaia",
        created_by=current_user.username,
        created_at=datetime.utcnow(),
    )
    db.add(reservation)
    db.commit()
    db.refresh(reservation)
    return reservation


@app.put("/api/reservations/{reservation_id}", response_model=ReservationOut)
def update_reservation(
    reservation_id: int,
    payload: ReservationUpdate,
    _: User = Depends(require_permission("edit")),
    db: Session = Depends(get_db),
):
    reservation = db.get(Reservation, reservation_id)
    if not reservation:
        raise HTTPException(status_code=404, detail="Reserva no encontrada")

    reservation.name = payload.name
    reservation.date = payload.date
    reservation.party_size = payload.party_size
    reservation.time = payload.time
    reservation.contact = payload.contact
    reservation.observations = payload.observations
    db.commit()
    db.refresh(reservation)
    return reservation
