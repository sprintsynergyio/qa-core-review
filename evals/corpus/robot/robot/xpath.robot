*** Test Cases ***
Clicks a deep button
    Click Element    xpath=/html/body/div/div[1]/button
    Should Be Equal    ${total}    32.39
