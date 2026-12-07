*** Test Cases ***
Tax is checked 3
    Should Be Equal    ${tax}    3.40
    IF    ${tax} > 0
        Log    tax is present
    END
