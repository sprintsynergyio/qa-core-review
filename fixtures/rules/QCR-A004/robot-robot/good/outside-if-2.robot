*** Test Cases ***
Tax is checked 2
    Should Be Equal    ${tax}    2.40
    IF    ${tax} > 0
        Log    tax is present
    END
