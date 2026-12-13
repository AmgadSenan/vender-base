# -*- coding: utf-8 -*-
# Part of Odoo. See LICENSE file for full copyright and licensing details.

import logging
import requests
import uuid

from odoo import modules, _
from odoo.exceptions import UserError
from odoo.tools import exception_to_unicode
# Compatibility exports for existing IAP addon callers.
from odoo.tools.mail import _MAIL_PROVIDERS, _MAIL_DOMAIN_BLACKLIST, mail_prepare_for_domain_search

_logger = logging.getLogger(__name__)

DEFAULT_ENDPOINT = 'https://iap.odoo.com'


#----------------------------------------------------------
# Tools globals
#----------------------------------------------------------

# List of country codes for which we should offer state filtering when mining new leads.
# See crm.iap.lead.mining.request#_compute_available_state_ids() or task-2471703 for more details.
_STATES_FILTER_COUNTRIES_WHITELIST = set([
    'AR', 'AU', 'BR', 'CA', 'IN', 'MY', 'MX', 'NZ', 'AE', 'US'
])


#----------------------------------------------------------
# Tools
#----------------------------------------------------------

def iap_get_endpoint(env):
    url = env['ir.config_parameter'].sudo().get_str('iap.endpoint') or DEFAULT_ENDPOINT
    return url


class InsufficientCreditError(Exception):
    pass


class IAPServerError(requests.HTTPError):
    # We extend HTTPError as it is a subclass of RequestException, it makes error handling on the caller side easier
    pass


def iap_jsonrpc(url, method='call', params=None, timeout=15, raise_user_error=False):
    """
    Calls the provided JSON-RPC endpoint, unwraps the result and
    returns JSON-RPC errors as exceptions.
    :param string url: URL to call
    :param string method: JSON-RPC method to call
    :param dict params: params to pass to the JSON-RPC call
    :param int timeout: Timeout in seconds to wait for a response
    :param bool raise_user_error: Raises a generic UserError exception if an error occurs
        Useful if you don't want to handle the exception yourself and just want to show a generic message to the user
    :raise: UserError in case of an error during the request and raise_user_error is True
    :raise: requests.RequestException in case of an error during the request and raise_user_error is False
    :raise: InsufficientCreditError in case of insufficient IAP credits
    """
    if modules.module.current_test:
        if raise_user_error:
            raise UserError("Unavailable during tests.")  # pylint: disable=missing-gettext
        else:
            raise IAPServerError("Unavailable during tests.")

    try:
        return _iap_jsonrpc(url, method, params, timeout)
    except InsufficientCreditError:
        raise
    except Exception as e:
        if raise_user_error:
            raise UserError(_("An error occurred while reaching %s. Please contact Odoo support if this error persists.", url)) from e
        else:
            raise


def _iap_jsonrpc(url, method, params, timeout):
    payload = {
        'jsonrpc': '2.0',
        'method': method,
        'params': params,
        'id': uuid.uuid4().hex,
    }

    _logger.info('iap jsonrpc %s', url)
    try:
        req = requests.post(url, json=payload, timeout=timeout)
        req.raise_for_status()
        response = req.json()
        _logger.info("iap jsonrpc %s responded in %.3f seconds", url, req.elapsed.total_seconds())
        if 'error' in response:
            name = response['error']['data'].get('name').rpartition('.')[-1]
            if name == 'InsufficientCreditError':
                credit_error = InsufficientCreditError(response['error']['data'].get('message'))
                credit_error.data = response['error']['data']
                raise credit_error
            else:
                _logger.warning("iap jsonrpc %s failed, an error occurred on the IAP server")
                raise IAPServerError("An error occurred on the IAP server")
        return response.get('result')
    except requests.Timeout:
        _logger.warning("iap jsonrpc %s timed out", url)
        raise
    except requests.RequestException as e:
        _logger.warning("iap jsonrpc %s failed, %s: %s", url, e.__class__.__name__, exception_to_unicode(e))
        raise
