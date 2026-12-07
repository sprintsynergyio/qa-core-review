*** Test Cases ***
Clicks a stable id 3
    Click Element    id=login-button-3
    Should Be Equal    ${total}    3
