Feature: Focused rule
  @Only # expect: QCR-F001
  Rule: Errors
    Scenario: Locked
      Given I am on the shop
      When I log in as "locked_out_user"
      Then I see the error "Epic sadface: Sorry, this user has been locked out."
