*** Test Cases ***
Tax is checked 3
    IF    ${tax} > 0
        TRY
            Click Element    id=tax-info
        EXCEPT
            Log    no tax info
        END
    END
    Should Be Equal    ${tax}    3.40
