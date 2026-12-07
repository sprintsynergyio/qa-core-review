*** Test Cases ***
Clicks with a colon locator 1
    Click Element    xpath://div[2]/div[1]/div[3]/button    # expect: QCR-S001
    Element Should Be Visible    id:checkout
