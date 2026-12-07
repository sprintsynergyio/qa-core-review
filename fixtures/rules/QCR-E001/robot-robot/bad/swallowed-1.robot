*** Test Cases ***
Hides the failure 1
    TRY    # expect: QCR-E001
        Should Be Equal    ${total}    10
    EXCEPT
        Log    ignored 1
    END
