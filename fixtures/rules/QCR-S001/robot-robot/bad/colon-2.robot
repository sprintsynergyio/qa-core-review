*** Test Cases ***
Clicks with a colon locator 2
    Click Element    xpath:/html/body/div/main/div[2]/a    # expect: QCR-S001
    Element Should Be Visible    id:checkout
