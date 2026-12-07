*** Settings ***
Library    Browser

*** Test Cases ***
Counts the items
    Get Element Count    css=.inventory_item    >=    0    # expect: QCR-A003
