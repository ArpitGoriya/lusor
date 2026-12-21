# Notion App Skill Notes

## Overview

This skill describes how a mobile agent can navigate Notion and help users organize pages, notes, tasks, and databases.

## Main workflows

- Navigate the workspace and locate existing pages.
- Search for pages using the app's search functionality.
- Create pages and organize content with headings, lists, and checklists.
- Add and update entries in existing databases.
- Work with task properties such as status, priority, and due dates.

## Interface considerations

- Notion workspaces can contain many pages and nested sections, so the agent should confirm the correct destination before editing.
- Database layouts can differ. The agent should inspect the visible properties instead of assuming every database has the same fields.
- Mobile controls and navigation may vary between Android and iOS.
- Page edits should be checked after the action to confirm that the content was saved.

## Safety considerations

- Do not delete or archive content without explicit confirmation.
- Do not share pages or invite workspace members without permission.
- Do not expose private workspace information.
- Ask for clarification when the intended page or database is ambiguous.

## Verification status

This skill is a documentation submission. It has not yet been verified through a real-device execution.
