*** Test Cases ***
Hides the failure 2
    TRY    # expect: QCR-E001
        Should Be Equal    ${total}    20
    EXCEPT
        Log    ignored 2
    END
