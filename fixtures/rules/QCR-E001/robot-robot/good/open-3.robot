*** Test Cases ***
Shows the failure 3
    TRY
        Should Be Equal    ${total}    30
    EXCEPT    AS    ${error}
        Fail    The total is wrong: ${error}
    END
    Run Keyword And Continue On Failure    Should Be Equal    ${count}    3
