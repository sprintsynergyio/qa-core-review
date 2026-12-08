Feature: A skip tag on examples that are not all skipped
  Scenario Outline: Error messages
    Given I am on the shop
    When I log in as "<user>"
    Then I see the error "<error>"

    Examples:
      | user            | error                                               |
      | locked_out_user | Epic sadface: Sorry, this user has been locked out. |

    @skip
    Examples:
      | user | error |
      | none | none  |
