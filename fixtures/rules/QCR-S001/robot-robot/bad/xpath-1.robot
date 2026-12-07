*** Test Cases ***
Clicks a deep path 1
    Click Element    xpath=/html/body/div/div[1]/button    # expect: QCR-S001
    Should Be Equal    ${total}    1
