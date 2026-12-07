*** Test Cases ***
Tax is inside a condition 3
    IF    ${tax} > 3
        Should Be Equal    ${tax}    3.40    # expect: QCR-A004
    END
