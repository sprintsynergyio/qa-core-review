*** Test Cases ***
Tax is checked 1
    Should Be Equal    ${tax}    1.40
    IF    ${tax} > 0
        Log    tax is present
    END
