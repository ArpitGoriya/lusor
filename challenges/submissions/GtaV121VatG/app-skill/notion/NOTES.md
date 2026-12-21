# Notion Mobile App Skill Notes

## Overview

This skill documents how a mobile agent can navigate Notion and help users organize their workspace. It focuses on page navigation, search, content editing, task management, and database interactions.

## Supported workflows

### Workspace navigation
- Open the workspace navigation menu.
- Locate pages and nested sections.
- Identify the currently selected workspace.

### Page management
- Search for existing pages.
- Create pages with clear titles.
- Add headings, paragraphs, bullet lists, and checklists.
- Edit existing page content.
- Confirm that changes are saved.

### Task management
- Inspect existing task databases.
- Identify available task properties.
- Create and update tasks when requested.
- Verify changes to task status, priority, and due dates.

### Database management
- Open existing databases.
- Inspect available properties and views.
- Add and update entries.
- Confirm that database changes appear correctly.

## Interface considerations

- Notion workspaces can contain many nested pages.
- The mobile navigation layout may differ between Android and iOS.
- Database properties vary depending on how each workspace is configured.
- Some controls may appear in page menus or contextual menus.
- The agent should follow visible interface labels rather than relying on fixed screen coordinates.

## Potential difficulties

- Multiple pages may have similar titles.
- The requested page may be located inside a nested section.
- Database views may display different properties.
- Workspace permissions may prevent certain changes.
- Mobile interface controls may vary across app versions.

## Agent strategy

1. Identify the active workspace.
2. Locate the requested page or database.
3. Confirm the destination before making changes.
4. Perform only the requested action.
5. Review the result.
6. Confirm that the change was saved.
7. Report any limitations.

## Safety considerations

- Do not delete or archive content without explicit confirmation.
- Do not share pages or invite members without permission.
- Do not modify unrelated workspace content.
- Do not expose private workspace information.
- Ask for clarification when the requested action is ambiguous.

## Verification status

This submission currently contains written skill documentation. It has not been tested through a real-device execution.

Android and iOS behavior should be verified separately before claiming support for both platforms.
