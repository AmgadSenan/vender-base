# -*- coding: utf-8 -*-
# Part of Odoo. See LICENSE file for full copyright and licensing details.

from unittest.mock import patch
from odoo.tests.common import tagged, TransactionCase


def just_raise(*args):
    raise Exception("We should not be here.")


@tagged('at_install', '-post_install')  # LEGACY at_install
class TestResConfig(TransactionCase):

    def setUp(self):
        super(TestResConfig, self).setUp()

        self.user = self.env.ref('base.user_admin')
        self.company = self.env['res.company'].create({'name': 'oobO'})
        self.user.write({'company_ids': [(4, self.company.id)], 'company_id': self.company.id})
        Settings = self.env['res.config.settings'].with_user(self.user.id)
        self.config = Settings.create({})

    def test_multi_company_res_config_group(self):
        # Enable/Disable a group in a multi-company environment
        # 1/ All the users should be added/removed from the group
        # and not only the users of the allowed companies
        # 2/ The changes should be reflected for new users (Default User Template)

        company = self.env['res.company'].create({'name': 'My Last Company'})
        partner = self.env['res.partner'].create({
            'name': 'My User'
        })
        user = self.env['res.users'].create({
            'login': 'My User',
            'company_id': company.id,
            'company_ids': [(4, company.id)],
            'partner_id': partner.id,
        })

        ResConfig = self.env['res.config.settings']
        default_values = ResConfig.default_get(list(ResConfig.fields_get()))

        # Case 1: Enable a group
        default_values.update({'group_multi_currency': True})
        ResConfig.create(default_values).execute()
        self.assertTrue(user in self.env.ref('base.group_multi_currency').sudo().all_user_ids)

        new_partner = self.env['res.partner'].create({'name': 'New User'})
        new_user = self.env['res.users'].create({
            'login': 'My First New User',
            'company_id': company.id,
            'company_ids': [(4, company.id)],
            'partner_id': new_partner.id,
        })
        self.assertTrue(new_user in self.env.ref('base.group_multi_currency').sudo().all_user_ids)

        # Case 2: Disable a group
        default_values.update({'group_multi_currency': False})
        ResConfig.create(default_values).execute()
        self.assertTrue(user not in self.env.ref('base.group_multi_currency').sudo().all_user_ids)

        new_partner = self.env['res.partner'].create({'name': 'New User'})
        new_user = self.env['res.users'].create({
            'login': 'My Second New User',
            'company_id': company.id,
            'company_ids': [(4, company.id)],
            'partner_id': new_partner.id,
        })
        self.assertTrue(new_user not in self.env.ref('base.group_multi_currency').sudo().all_user_ids)

    def test_no_install(self):
        """Make sure that when saving settings,
           no modules are installed if nothing was set to install.
        """
        # check that no module should be installed in the first place
        config_fields = self.config._get_classified_fields()
        for module in config_fields['module']:
            if self.config[f'module_{module.name}']:
                self.assertTrue(module.state != 'uninstalled',
                                "All set modules should already be installed.")
        # if we try to install something, raise; so nothing should be installed
        with patch('odoo.addons.base.models.ir_module.IrModuleModule.button_immediate_install', new=just_raise):
            self.config.execute()

    def test_install(self):
        """Make sure that the previous test is valid, i.e. when saving settings,
           it starts module install if something was set to install.
        """
        config_fields = self.config._get_classified_fields()
        # set the first uninstalled module to install
        module_to_install = next((m for m in config_fields['module'] if m.state == 'uninstalled'), None)
        if module_to_install is None:
            self.skipTest("The curated Vender settings expose no uninstalled module.")
        self.config[f'module_{module_to_install.name}'] = True

        with patch('odoo.addons.base.models.ir_module.IrModuleModule.button_immediate_install', new=just_raise):
            with self.assertRaisesRegex(Exception, "We should not be here."):
                self.config.execute()

    def test_no_uninstall_module_installed_by_set_values(self):
        """A module installed as a side effect of set_values() (e.g. by loading a chart template)
           has an unchecked box in the settings, which must not be read as a request to uninstall it.
        """
        config_fields = self.config._get_classified_fields()
        module = next((m for m in config_fields['module'] if m.state == 'uninstalled'), None)
        if module is None:
            self.skipTest("The curated Vender settings expose no uninstalled module.")
        self.assertFalse(self.config[f'module_{module.name}'])

        def set_values(settings):
            module.state = 'installed'

        with patch.object(self.env.registry['res.config.settings'], 'set_values', set_values), \
             patch('odoo.addons.base.models.ir_module.IrModuleModule.button_immediate_uninstall', new=just_raise):
            self.config.execute()


@tagged('post_install', '-at_install')
class TestCuratedSettings(TransactionCase):
    def test_curated_settings_view_and_save(self):
        from lxml import etree

        settings = self.env['res.config.settings']
        view = settings.get_view(
            self.env.ref('base.res_config_settings_view_form').id, 'form')
        arch = etree.fromstring(view['arch'].encode())
        module_fields = set(arch.xpath("//field[starts-with(@name, 'module_')]/@name"))
        available = set(self.env['ir.module.module'].search([]).mapped('name'))
        self.assertFalse({field[7:] for field in module_fields} - available)
        for setting_id in ('company_details_settings', 'active_user_setting',
                           'access_rights', 'languages_setting',
                           'vender_currencies_setting', 'document_layout_setting'):
            self.assertTrue(arch.xpath(f"//setting[@id='{setting_id}']"), setting_id)
        if 'mail' in self.env.registry._init_modules:
            for setting_id in ('email_servers_setting', 'email-alias-setting',
                               'activities_setting', 'mail_templates_setting'):
                self.assertTrue(arch.xpath(f"//setting[@id='{setting_id}']"), setting_id)
        if 'portal' in self.env.registry._init_modules:
            self.assertTrue(arch.xpath("//field[@name='portal_allow_api_keys']"))
        before = self.env['ir.module.module'].search_read([], ['state'], order='id')
        values = settings.default_get(list(settings._fields))
        with patch('odoo.addons.base.models.ir_module.IrModuleModule.button_immediate_install', new=just_raise):
            result = settings.create(values).execute()
        self.assertNotEqual(result.get('res_model'), 'base.module.uninstall')
        self.assertEqual(before, self.env['ir.module.module'].search_read([], ['state'], order='id'))

    def test_vender_fresh_profile_defaults(self):
        if 'auth_signup' not in self.env.registry._init_modules:
            self.skipTest("Authentication signup module is not installed")
        params = self.env['ir.config_parameter'].sudo()
        self.assertEqual(params.get_str('auth_signup.invitation_scope'), 'b2b')
        self.assertTrue(params.get_bool('auth_signup.reset_password'))
        template = self.env.ref('auth_signup.set_password_email').with_context(lang='en_US')
        self.assertIn('Vender', template.subject)
        self.assertNotIn('https://odoo.com', template.body_html)
        self.assertEqual(self.env.ref('base.partner_root').with_context(lang='en_US').name, 'Vender')
