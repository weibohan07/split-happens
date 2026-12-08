# Heuristic Evaluation

## 1. Expense creation is a bit overwhelming

**Feedback:** There are quite a lot of fields when adding an expense, especially when there are multiple roommates. It might be easier to split the process into two steps, one for entering the expense details and another for deciding how to split it.

**Heuristic:** Aesthetic and Minimalist Design

**Severity:** 2 — Minor usability problem

**Design Revision:** We separated the expense creation form into two steps: Details and Split. Users first enter the basic expense information and then determine how the expense is divided among roommates. Optional notes are collapsed by default, and the splitting step is skipped for households with only one member. This reduces the amount of information presented at once.

## 2. Expense splits could be more visual

**Feedback:** It would be nice to have some sort of visual indicator showing how the expense is divided instead of just numbers.

**Heuristic:** Recognition Rather Than Recall

**Severity:** 1 — Cosmetic problem

**Design Revision:** We added a segmented bar that visualizes each roommate's share using different colors. The bar updates dynamically as users change the amount or weights. We also included this visualization in the expense details and recurring bill interfaces, making it easier to compare shares at a glance.

## 3. Payment wording is confusing

**Feedback:** It says "Amount received" even when I'm the one paying.

**Heuristic:** Match Between System and the Real World

**Severity:** 2 — Minor usability problem

**Design Revision:** The payment form now displays either "You paid" or "You received" depending on the direction of the payment. It also explicitly states who owes whom and the outstanding amount, making the purpose of the transaction clearer.

## 4. Payment history and corrections

**Feedback:** It would be helpful to have a separate page for past payments. If someone accidentally records the wrong amount and doesn't undo it immediately, there should be a way to find that payment later and correct it.

**Heuristic:** User Control and Freedom

**Severity:** 3 — Major usability problem

**Design Revision:** We added a dedicated Payments page where users can view and filter past payment records. Users can undo payments they previously recorded, even after leaving the original page. Before confirming, the interface displays how the balance will change and asks for a reason. The original payment remains in the history marked as undone, allowing mistakes to be corrected without losing the historical record.
