# GitHub Issues & Projects operating plan
Proposed project: **Read & Reveal Development Studio**. No project creation, repository setting, or live workflow change is required to adopt this document.

## Board
Backlog → Ready → In progress → Review → QA → Awaiting owner approval → Done.
Blocked is a status or field; record reason and next action. Done means acceptance verified, not merely code written. For docs-only work, owner may approve closure without deploying.

Fields: Priority (P0/P1/P2), Area (Frontend/Backend-AI/UX/Learning/QA/Security/DevOps), Phase (0–5), Role (text/single select), Size (S/M/L), Risk (Low/Medium/High), Status. Use current labels bug, enhancement, documentation, accessibility where applicable; proposed custom labels and settings only after owner approval.

Views: Board by status; Sprint table filtered Ready/In progress/Review/QA; Roadmap grouped phase; owner approval queue.

## Issue contract
Title [P#][Area] concise outcome; context and expected learner behavior; scope/out-of-scope; accountable role; dependencies; measurable acceptance criteria; test evidence; risk and approval requirements. Use private reporting for sensitive security details. Link one issue per focused PR; don't auto-close until release criteria satisfied.

## Working rhythm
Owner sets sprint goal; Tech Lead triages dependencies and issues; implementers propose PRs; separate QA/Security passes as appropriate; Owner approves release. Start with at most two active tasks to avoid conflicts in index.html. End each sprint with evidence and next priorities.

## Setup steps (proposal)
1. In repository owner's GitHub Projects, create a board named Read & Reveal Development Studio.
2. Add the above fields and status values, then link repo and add selected issues.
3. Set project visibility with owner; do not expose sensitive review artifacts.
4. Consider main branch protection, PR-only status checks and GitHub Actions validation in separate owner-approved changes. Confirm required review settings will not lock out the solo owner.
5. Keep Pages/Cloudflare/Firebase changes out of planning PR. Owner decides exact SHA and deployment after reviews.

No automated jobs or permanent AI accounts are created by this plan; roles can be invoked per task.
