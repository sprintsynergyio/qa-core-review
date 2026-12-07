*** Test Cases ***
Rejects an empty cart 3
    Should Be Equal    ${error}    invalid
Adds an item 3
    Should Be Equal    ${total}    3
