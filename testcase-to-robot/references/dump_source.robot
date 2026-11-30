*** Comments ***
Template for capturing the live screen's UI tree so the skill can pick a real locator.
Copy to a temporary file in the results folder (never commit it), replace the
placeholders with the repository's own keywords, and run it with:
    robot --outputdir <results>/locator-dump <copied file>
Then read <results>/locator-dump/page_source.xml.

*** Settings ***
Library           AppiumLibrary
Library           OperatingSystem
# Resource        ../resources/<shared keywords file>.robot

*** Variables ***
${OUTPUT_FILE}    ${OUTPUT DIR}/page_source.xml

*** Test Cases ***
Dump Page Source
    # 1. Open the app the same way the repository's tests do, e.g.:
    # <Open App Keyword>
    # 2. Navigate to the screen that holds the missing element, reusing existing keywords:
    # <Login Keyword>
    # <Go To Screen Keyword>
    ${source}=    Get Source
    Create File    ${OUTPUT_FILE}    ${source}
    Capture Page Screenshot    ${OUTPUT DIR}/screen.png
    # 3. Close the app the same way the repository does:
    # <Close App Keyword>
