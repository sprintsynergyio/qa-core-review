*** Test Cases ***
Tax is checked 2
    IF    ${tax} == 0    Log    no tax    WARN
    Should Be Equal    ${tax}    2.40
