// Nút Cấp và Thu hồi trên hồ sơ tài sản. Hai hộp thoại nằm ở thg_asset_list.js.
frappe.ui.form.on("THG Asset", {
	setup(frm) {
		frm.set_query("employee", () => ({ filters: { status: "Active" } }));
	},

	refresh(frm) {
		if (frm.is_new() || frm.doc.disabled || !frm.perm[0]?.write) return;
		const [label, action] = frm.doc.employee ? ["Thu hồi", "take_back"] : ["Cấp", "issue"];
		frm.add_custom_button(label, () => {
			if (frm.is_dirty()) {
				frappe.msgprint("Lưu các thay đổi trên hồ sơ trước đã.");
				return;
			}
			thg.assets[action](frm.doc, () => frm.reload_doc());
		});
	},

	employee(frm) {
		if (frm.is_new() && frm.doc.employee && !frm.doc.issued_on) {
			frm.set_value("issued_on", frappe.datetime.get_today());
		}
	},
});
