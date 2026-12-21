import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable, map, of, switchMap } from 'rxjs';
import { ALERT_RULES_PAGE_SIZE } from '../consts/alert-rules.consts';
import { API_BASE } from '../consts/app.consts';
import { toAlertRule, toAlertRuleFields, toEditFields } from '../domain/alert-rules.util';
import { AlertRule, AlertRuleDto, AlertRuleFields } from '../types/alert-rules.types';

const ALERT_RULE_API = `${API_BASE}/alert-rule`;

/** Alert rules (`/alert-rule`): the ones the user created, is an editor of or is alerted by. */
@Injectable({ providedIn: 'root' })
export class AlertRuleService {
  constructor(private readonly _httpClient: HttpClient) {}

  /** Newest first. */
  public list(): Observable<AlertRule[]> {
    return this._list().pipe(map((rules) => rules.map(toAlertRule)));
  }

  public isNameTaken(name: string): Observable<boolean> {
    return this._httpClient.get<boolean>(`${ALERT_RULE_API}/nameExists/${encodeURIComponent(name)}`);
  }

  public create(fields: AlertRuleFields): Observable<unknown> {
    return this._httpClient.post(`${ALERT_RULE_API}/create`, toAlertRuleFields(fields));
  }

  /** The server answers with the rule as it was; `null` when there is none. */
  public edit(id: string, fields: AlertRuleFields): Observable<unknown> {
    return this._httpClient.put(`${ALERT_RULE_API}/edit`, { ...toAlertRuleFields(fields), _id: id });
  }

  /**
   * `edit` takes the whole rule, so the rest is sent as the server has it now: a change a colleague just made stays.
   * `null` when there is no such rule.
   */
  public setActive(id: string, isActive: boolean): Observable<unknown> {
    return this._list().pipe(
      map((rules) => rules.find((rule) => rule._id === id)),
      switchMap((rule) =>
        rule ? this._httpClient.put(`${ALERT_RULE_API}/edit`, { ...toEditFields(rule), _id: id, isActive }) : of(null),
      ),
    );
  }

  /** The API deletes by name. */
  public remove(name: string): Observable<unknown> {
    return this._httpClient.delete(`${ALERT_RULE_API}/${encodeURIComponent(name)}`);
  }

  private _list(): Observable<AlertRuleDto[]> {
    return this._httpClient.get<AlertRuleDto[]>(ALERT_RULE_API, { params: { limit: ALERT_RULES_PAGE_SIZE } });
  }
}
