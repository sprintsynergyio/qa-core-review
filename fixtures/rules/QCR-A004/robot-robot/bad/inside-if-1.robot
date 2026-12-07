*** Test Cases ***
Tax is inside a condition 1
    IF    ${tax} > 1
        Should Be Equal    ${tax}    1.40    # expect: QCR-A004
    END
