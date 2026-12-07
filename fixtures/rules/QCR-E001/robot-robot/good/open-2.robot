*** Test Cases ***
Shows the failure 2
    ${passed}=    Run Keyword And Return Status    Should Be Equal    ${total}    20
    Should Be True    ${passed}
