# Animated Budget Tracker

A personal budgeting app: one person sets spending limits, records what they earn and spend, and sees how close they are to each limit.

## Language

**Budget**:
One person's private plan for their spending, made up of the **Limits** they have set. It has exactly one owner and one currency.
_Avoid_: Plan, wallet, account

**Category**:
A named kind of spending, such as Food or Transport, that an **Expense** belongs to.
_Avoid_: Envelope, tag, bucket

**Limit**:
The most a person intends to spend in a **Category**. Going past it is allowed and never takes money from another **Category**.
_Avoid_: Allocation, envelope, cap, budget (for a single category)

**Overspent**:
Describes a **Category** whose **Expenses** add up to more than its **Limit**.
_Avoid_: Over budget, exceeded, negative

**Transaction**:
A single record of money coming in or going out, entered by hand. It is either an **Expense** or an **Income**.
_Avoid_: Entry, payment, record

**Expense**:
A **Transaction** for money spent, belonging to a **Category**.
_Avoid_: Purchase, spend, debit

**Income**:
A **Transaction** for money received.
_Avoid_: Earning, deposit, credit
