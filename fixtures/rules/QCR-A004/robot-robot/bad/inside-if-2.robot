*** Test Cases ***
Tax is inside a condition 2
    Run Keyword If    ${tax} > 2    Should Be Equal    ${tax}    2.40    # expect: QCR-A004
