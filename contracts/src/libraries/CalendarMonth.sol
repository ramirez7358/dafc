// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @notice Gregorian calendar months in UTC, using constant-time civil-day arithmetic.
library CalendarMonth {
    function bounds(uint256 timestamp)
        internal
        pure
        returns (uint256 period, uint256 start, uint256 end)
    {
        // Civil calendar conversion, with a March-based year and 400-year eras.
        uint256 z = timestamp / 1 days + 719468;
        uint256 era = z / 146097;
        uint256 doe = z - era * 146097;
        uint256 yoe = (doe - doe / 1460 + doe / 36524 - doe / 146096) / 365;
        uint256 year = yoe + era * 400;
        uint256 doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
        uint256 mp = (5 * doy + 2) / 153;
        uint256 day = doy - (153 * mp + 2) / 5 + 1;
        uint256 month = mp < 10 ? mp + 3 : mp - 9;
        if (month <= 2) ++year;
        uint256 length = 31;
        if (month == 4 || month == 6 || month == 9 || month == 11) {
            length = 30;
        } else if (month == 2) {
            length = year % 4 == 0 && (year % 100 != 0 || year % 400 == 0) ? 29 : 28;
        }
        period = year * 12 + month - 1;
        start = timestamp - timestamp % 1 days - (day - 1) * 1 days;
        end = start + length * 1 days;
    }
}
