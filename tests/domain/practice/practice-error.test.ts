import { describe, expect, it } from 'vitest';
import { fromIssue } from '@/domain/practice/practice-error';

describe('fromIssue', () => {
  it('fromIssue_withRequired_returnsNameRequired', () => {
    expect(fromIssue({ field: 'practiceMemberName', code: 'REQUIRED' }, 'NAME')).toEqual({ code: 'NAME_REQUIRED' });
  });

  it('fromIssue_withTooLong_returnsNameTooLongWithParams', () => {
    expect(
      fromIssue({ field: 'practiceMemberName', code: 'TOO_LONG', params: { max: 20, actual: 21 } }, 'NAME'),
    ).toEqual({ code: 'NAME_TOO_LONG', params: { max: 20, actual: 21 } });
  });

  it('fromIssue_withTooLongWithoutParams_omitsParams', () => {
    expect(fromIssue({ field: 'x', code: 'TOO_LONG' }, 'NAME')).toEqual({ code: 'NAME_TOO_LONG' });
  });

  it('fromIssue_withInvalidChar_returnsNameInvalidChar', () => {
    expect(fromIssue({ field: 'x', code: 'INVALID_CHAR' }, 'NAME')).toEqual({ code: 'NAME_INVALID_CHAR' });
  });

  it('fromIssue_withOtherCode_fallsBackToInvalidChar', () => {
    expect(fromIssue({ field: 'x', code: 'INVALID_FORMAT' }, 'NAME')).toEqual({ code: 'NAME_INVALID_CHAR' });
  });
});