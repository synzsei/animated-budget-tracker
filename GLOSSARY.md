# Sundown

A personal budgeting app: one person sets spending limits, records what they earn and spend, and sees how close they are to each limit.

## Language

**Budget**:
One person's private plan for their spending, made up of the **Limits** they have set. It has exactly one owner and one currency, and runs in **Budget Months**.
_Avoid_: Plan, wallet, account

**Budget Month**:
A calendar month, from the 1st to its last day, over which **Expenses** are measured against **Limits**. Unused money never carries into the next one.
_Avoid_: Period, cycle, pay period

**Category**:
A named kind of spending, such as Food or Transport, that an **Expense** or **Refund** belongs to. It may have a **Limit** or none.
_Avoid_: Envelope, tag, bucket

**Archived Category**:
A **Category** its owner has retired. It counts through the **Budget Month** it was archived in, is absent from later ones, and keeps its history.
_Avoid_: Deleted, hidden, inactive

**Limit**:
The most a person intends to spend in a **Category** in one **Budget Month**. It repeats each month until changed, and a change never alters past months; going past it is allowed.
_Avoid_: Allocation, envelope, cap, budget (for a single category)

**Spent**:
The **Expenses** in a **Category** during a **Budget Month**, minus its **Refunds**.
_Avoid_: Used, total

**Left to Spend**:
All **Limits** for a **Budget Month** minus what is **Spent** in the **Categories** that have one. **Income** and **Categories** without a **Limit** do not affect it.
_Avoid_: Balance, remaining, available, safe to spend

**Overspent**:
Describes a **Category** where more is **Spent** than its **Limit** in a **Budget Month**.
_Avoid_: Over budget, exceeded, negative

**Dusk**:
Describes a **Category** where at least 80% of its **Limit** is **Spent** but it is not yet **Overspent**.
_Avoid_: Warning, at risk, near limit

**Transaction**:
A single record of money coming in or going out, entered by hand and dated today or earlier. It is an **Expense**, an **Income** or a **Refund**.
_Avoid_: Entry, payment, record

**Expense**:
A **Transaction** for money spent, belonging to a **Category**.
_Avoid_: Purchase, spend, debit

**Income**:
A **Transaction** for money received.
_Avoid_: Earning, deposit, credit

**Refund**:
A **Transaction** for money returned from earlier spending, which reduces what is **Spent** in its **Category**. It is not **Income**.
_Avoid_: Return, credit, negative expense

**Unsynced Transaction**:
A **Transaction** added on a phone that has not yet reached the server, so it exists only on that phone.
_Avoid_: Pending, draft, offline transaction
