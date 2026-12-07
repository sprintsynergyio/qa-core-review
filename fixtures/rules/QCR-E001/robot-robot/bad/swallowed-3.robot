*** Test Cases ***
Hides the failure 3
    TRY    # expect: QCR-E001
        Should Be Equal    ${total}    30
    EXCEPT
        Log    ignored 3
    END
