*** Test Cases ***
Rejects an empty cart 2
    Should Be Equal    ${error}    invalid
Adds an item 2
    Should Be Equal    ${total}    2
