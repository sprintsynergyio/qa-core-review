*** Test Cases ***
Clicks a deep path 2
    Click Element    xpath=/html/body/div/div[2]/button    # expect: QCR-S001
    Should Be Equal    ${total}    2
