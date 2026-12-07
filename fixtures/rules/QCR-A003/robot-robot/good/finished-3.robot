*** Settings ***
Library    Browser

*** Test Cases ***
Finished check 3
    Get Element Count    css=.inventory_item    ==    43
