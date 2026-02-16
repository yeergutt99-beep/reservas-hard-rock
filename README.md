# Hard Rock Ushuaia - Gestión Interna de Reservas

Aplicación web para administración interna de reservas de **Hard Rock Ushuaia**.

Incluye:
- backend en Python (FastAPI + SQLAlchemy)
- frontend web (HTML + CSS + JavaScript)
- autenticación con usuario/contraseña y permisos por rol
- scripts ejecutables para levantar el proyecto rápidamente

---

## 1) Arquitectura breve

- **Backend (Python)**: `app/main.py` expone endpoints REST para login, usuarios y reservas.
- **Persistencia**: SQLAlchemy con SQLite por defecto (`hardrock.db`).
- **Auth**: JWT Bearer + contraseñas hasheadas con bcrypt.
- **Frontend**: vista única en `templates/index.html` y lógica en `static/app.js`.

Estructura principal:

```text
app/
  main.py
  database.py
  models.py
  schemas.py
  security.py
static/
  app.js
  styles.css
templates/
  index.html
scripts/
  setup.sh
  run.sh
  bootstrap_admin.sh
```

---

## 2) Requisitos

- Python 3.11 o superior
- Bash (Linux/Mac/WSL)

---

## 3) Ejecutar localmente (rápido)

### Opción recomendada: con scripts ejecutables

```bash
./scripts/setup.sh
./scripts/run.sh
```

Abrir en navegador:
- http://127.0.0.1:8000

### Crear usuario administrador inicial (primer uso)

Con el servidor corriendo:

```bash
./scripts/bootstrap_admin.sh admin admin123
```

También puedes hacerlo desde la propia UI en “Primer uso: crear administrador”.

---

## 4) Ejecutar localmente (manual)

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```

---

## 5) Usuarios y permisos

Permisos disponibles:
- `view` → ver/listar reservas
- `create` → crear reservas
- `edit` → editar reservas
- `manage_users` → crear y listar usuarios

### ¿Cómo crear usuarios y asignar permisos?
1. Inicia sesión con un usuario que tenga `manage_users`.
2. En la sección **Usuarios y permisos**:
   - define `username` y `password`
   - marca los permisos con checkboxes
3. Guarda el usuario.

---

## 6) Gestión de reservas

Campos obligatorios:
- Nombre
- Fecha
- Cantidad de personas

Campos opcionales:
- Hora
- Contacto
- Observaciones

Características:
- filtros de visualización por **día / mes / año**
- listado ordenado en formato tabla
- banner de alerta permanente cuando existe alguna reserva con más de 15 personas
- todas las reservas quedan asociadas a `Hard Rock Ushuaia`

---

## 7) Endpoints principales

- `POST /api/bootstrap-admin` (solo cuando no hay usuarios)
- `POST /api/login`
- `GET /api/me`
- `GET /api/users` (requiere `manage_users`)
- `POST /api/users` (requiere `manage_users`)
- `GET /api/reservations?view=day|month|year&reference_date=YYYY-MM-DD`
- `POST /api/reservations` (requiere `create`)
- `PUT /api/reservations/{id}` (requiere `edit`)

---

## 8) Publicación online gratuita (para pruebas)

### Render (Web Service)
1. Subir este repositorio a GitHub.
2. En Render, crear `Web Service` conectando el repo.
3. Configurar:
   - Build Command: `pip install -r requirements.txt`
   - Start Command: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
4. Variables recomendadas:
   - `SECRET_KEY=una_clave_larga_segura`
   - opcional: `DATABASE_URL` para PostgreSQL gratuito (Neon/Supabase).

