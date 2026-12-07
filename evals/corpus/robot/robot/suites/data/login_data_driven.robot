*** Settings ***
Documentation     Invalid logins, one row per case.
Resource          ../../resources/common.resource
Suite Setup       Open Shop
Suite Teardown    Close Shop
Test Setup        Go To    ${URL}
Test Template     Login With Invalid Credentials Should Fail

*** Test Cases ***    USERNAME           PASSWORD          MESSAGE
Invalid User Name     invalid            ${PASSWORD}       Epic sadface: Username and password do not match any user in this service
Invalid Password      standard_user      invalid           Epic sadface: Username and password do not match any user in this service
Locked Out User       locked_out_user    ${PASSWORD}       Epic sadface: Sorry, this user has been locked out.
Empty User Name       ${EMPTY}           ${PASSWORD}       Epic sadface: Username is required
Empty Password        standard_user      ${EMPTY}          Epic sadface: Password is required
Both Empty            ${EMPTY}           ${EMPTY}          Epic sadface: Username is required
Upper Case User       STANDARD_USER      ${PASSWORD}       Epic sadface: Username and password do not match any user in this service
Spaces Around User    ${SPACE}standard_user${SPACE}    ${PASSWORD}    Epic sadface: Username and password do not match any user in this service

*** Keywords ***
Login With Invalid Credentials Should Fail
    [Arguments]    ${username}    ${password}    ${message}
    Login As    ${username}    ${password}
    Element Text Should Be    css=[data-test="error"]    ${message}
