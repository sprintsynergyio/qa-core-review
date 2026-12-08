Feature: Login

  Background:
    Given I am on the login page

  Scenario: The standard user signs in
    When I sign in as "standard_user"
    Then I see the products

  Scenario: A locked user is refused
    When I sign in as "locked_out_user"
    Then the error says "Epic sadface: Sorry, this user has been locked out."

  Scenario Outline: A wrong password is refused
    When I sign in as "<user>" with the password "<password>"
    Then the error says "Epic sadface: Username and password do not match any user in this service"

    Examples:
      | user          | password |
      | standard_user | nope     |
      | problem_user  | 1234     |

  Scenario: The page title
    Then the page title is shown

  Scenario: The visual user signs in
    When I sign in as "visual_user"
    Then I see the products page
