# Equity and retained earnings

The Chart of Accounts now has an explicit `EQUITY` type. Default accounts include
Opening Balance Equity (`6100`) and Retained Earnings (`6200`). Revenue and
expense accounts remain temporary result accounts; the current period result is
computed as `revenue - expenses` for reporting and is added once to explicit
equity for the Balance Sheet. It is not also counted as retained earnings.

Automatic year-end closing is intentionally not enabled yet. A future close
command must create an audited correcting journal and cannot mutate a prior
period.
