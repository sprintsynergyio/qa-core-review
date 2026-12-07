*** Test Cases ***
Rejects an empty cart 1
    Should Be Equal    ${error}    invalid
Adds an item 1
    Should Be Equal    ${total}    1
