# 🏠 Real Estate Community Platform — PRD (MVP)

## 1. Overview

Plataforma web para compra/renta de inmuebles basada en comunidad, donde usuarios pueden:

* Publicar propiedades
* Referir propiedades o compradores
* Ganar comisión por transacciones exitosas

El sistema se basa en **trazabilidad de referrals** y **distribución de comisiones**.

---

## 2. Objetivo del MVP

Validar que:

1. Podemos generar leads mediante referrals
2. Podemos rastrear correctamente el origen del lead
3. Podemos simular el cierre de una operación
4. Podemos calcular comisiones básicas

---

## 3. Roles

### User (base)

* Puede navegar propiedades

### Property Owner

* Puede crear propiedades

### Referrer

* Puede compartir propiedades con link único

### Agent (opcional en MVP)

* Gestiona leads y pipeline

### Admin

* Aprueba propiedades
* Marca deals como cerrados

---

## 4. Core Features (MVP)

### 4.1 Authentication

* Registro
* Login
* Roles

---

### 4.2 Properties

**Crear propiedad**

* title
* description
* price
* location
* images (mock/simple)
* owner_id

**Estados**

* draft
* pending
* approved
* rejected

---

### 4.3 Referral System (CORE)

Cada usuario tiene un `referral_code`.

Ejemplo:

```
/properties/:id?ref=USER123
```

**Reglas:**

* Primer referral registrado gana
* Se guarda:

  * referrer_id
  * property_id
  * timestamp

---

### 4.4 Lead Capture

Cuando un usuario entra con referral:

Se crea:

```
Lead:
- name
- phone/email
- property_id
- referrer_id
- status
```

**Estados:**

* new
* contacted
* visit_scheduled
* negotiating
* closed
* lost

---

### 4.5 Deals / Transactions

Un deal nace de un lead.

```
Deal:
- lead_id
- property_id
- buyer_id
- status
- final_price
- closed_at
```

---

### 4.6 Commission Engine (simple)

```
Commission:
- deal_id
- user_id
- amount
- status (pending/paid)
```

**Regla MVP:**

* % fijo (ej: 5%)
* reparto simple:

  * referrer: 20%
  * platform: 80%

---

### 4.7 Admin Panel (simple)

* aprobar propiedades
* ver leads
* mover estado de leads
* cerrar deals

---

## 5. Core Flows

### 5.1 Property Creation

1. Owner crea propiedad
2. Admin aprueba
3. Propiedad visible

---

### 5.2 Referral Flow

1. Usuario comparte link
2. Nuevo usuario entra con `ref`
3. Se registra lead
4. Se guarda relación referral

---

### 5.3 Lead → Deal

1. Lead creado
2. Admin/agente mueve pipeline
3. Deal se marca como cerrado

---

### 5.4 Commission

1. Deal cerrado
2. Se calcula comisión
3. Se asigna a referrer

---

## 6. Business Rules

* Un lead pertenece a un solo referrer
* El primer referral registrado gana
* Una propiedad es única (no duplicados)
* Solo admin puede cerrar deals
* Comisión se calcula al cerrar

---

## 7. Non-Goals (NO en MVP)

* Pagos reales
* Wallet
* Firma digital
* Chat en tiempo real
* Mobile app
* IA

---

## 8. Tech Stack

### Backend

* NestJS
* Prisma
* PostgreSQL

### Frontend

* Next.js
* Tailwind
* TanStack Query

---

## 9. Database Entities (MVP)

### User

* id
* email
* password
* role
* referral_code

---

### Property

* id
* owner_id
* title
* price
* location
* status

---

### Lead

* id
* property_id
* referrer_id
* name
* contact
* status

---

### Referral

* id
* property_id
* referrer_id
* lead_id
* created_at

---

### Deal

* id
* property_id
* lead_id
* final_price
* status

---

### Commission

* id
* deal_id
* user_id
* amount
* status

---

## 10. Success Metrics

* # propiedades creadas
* # referrals generados
* # leads capturados
* % leads → deals
* tiempo de cierre

---

## 11. First Milestone

✅ Usuario crea propiedad
✅ Usuario comparte referral link
✅ Otro usuario entra y se registra como lead
✅ Admin puede ver lead
✅ Admin puede cerrar deal
✅ Sistema calcula comisión

---

## 12. Future (Post-MVP)

* Wallet
* Pagos automáticos
* Reputación
* IA para matching
* CRM completo
* Notificaciones
* Mobile app

---

## 13. Key Insight

Este producto no es un marketplace tradicional.

Es un sistema de:

* distribución
* comunidad
* trazabilidad

El éxito depende del **referral system**, no del listado de propiedades.
