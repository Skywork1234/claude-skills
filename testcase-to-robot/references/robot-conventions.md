# Default Robot Framework conventions

Use these only where the repository does not already show a convention. The repository's existing tests always win.

## Structure of a new suite

```robot
*** Settings ***
Documentation     <what this suite covers, in the repo's language>
Resource          ../resources/<shared keywords file>.robot
Suite Setup       <repo's open-app keyword>
Suite Teardown    <repo's close-app keyword>
Test Tags         <ticket> <feature>

*** Test Cases ***
<Test name in the repo's language>
    [Documentation]    Source: <test case ID / title>. Ticket: <ticket if given>
    [Tags]             <priority or type if the repo uses tags>
    <Keyword>    <args>
    ...
```

When appending to an existing suite, add only to `*** Test Cases ***` (and `*** Keywords ***` if the file keeps local keywords). Do not reorder or edit existing tests.

## Locator priority (most to least stable)

1. Accessibility id — `accessibility_id=...` (React Native `accessibilityLabel` / `testID`, Flutter `Semantics` label)
2. Resource id — `id=com.example:id/...`
3. Android UiAutomator selector — `android=new UiSelector().text("...")` (text that is stable and unique on the screen)
4. XPath on text or content-desc — `xpath=//*[@text="..."]`
5. XPath by position/index — avoid; only as a last resort, with a comment explaining why

Store new locators as named variables or keywords in the matching resource file, e.g. `${PRODUCT_CARD_SELECT_BUTTON}`, never inline in many tests.

If the best available locator is weak (positional XPath), add a note to the PR suggesting developers add an accessibility id / testID.

## Waits

- Prefer `Wait Until Element Is Visible    ${locator}    timeout=10s` before interacting.
- Avoid `Sleep`. If an animation truly requires it, keep it short and comment why.

## Assertions

- Assert what the test case's expected result says, nothing more and nothing less.
- Text: `Element Text Should Be` / `Element Should Contain Text`.
- Presence: `Page Should Contain Element` / `Element Should Be Visible`.
- Layout/alignment checks: read `Get Element Location` / `Get Element Size` and compare with a small tolerance (e.g. 2 px), and say the tolerance in `[Documentation]`.
- Take `Capture Page Screenshot` at the key check so the report has evidence.

## Secrets and test data

- Secrets: `%{ENV_VAR}` or variables from a git-ignored file.
- Non-secret data (test phone numbers, branch codes, product names): the repo's variables file.

## TODO steps

```robot
    # TODO: ไม่พบ locator ของปุ่ม "<label>" ในหน้า <screen> — ต้องเปิดแอปจริงเพื่อดึง locator
    Fail    TODO: ยังไม่มี locator ของปุ่ม "<label>"
```
