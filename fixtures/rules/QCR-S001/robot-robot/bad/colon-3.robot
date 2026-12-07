*** Test Cases ***
Clicks with a colon locator 3
    Click Element    css:div > div:nth-child(3) > div > button    # expect: QCR-S001
    Element Should Be Visible    id:checkout
