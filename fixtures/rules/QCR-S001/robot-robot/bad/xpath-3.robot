*** Test Cases ***
Clicks a deep path 3
    Click Element    xpath=/html/body/div/div[3]/button    # expect: QCR-S001
    Should Be Equal    ${total}    3
