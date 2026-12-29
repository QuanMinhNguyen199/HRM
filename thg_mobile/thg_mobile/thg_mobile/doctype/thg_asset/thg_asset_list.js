// Màn Tài sản trong Desk (29/12/2026): tìm theo mã, cấp và thu hồi ngay trên danh sách.
// File này được nạp cùng meta của THG Asset nên thg_asset.js dùng chung hai hộp thoại bên dưới.
frappe.provide("thg.assets");

thg.assets.METHOD = "thg_mobile.thg_mobile.doctype.thg_asset.thg_asset.";

// asset: bản ghi tài sản đã chọn. Bỏ trống thì hộp thoại có ô tìm theo mã.
thg.assets.issue = function (asset, on_done) {
	const dialog = new frappe.ui.Dialog({
		title: asset ? `Cấp ${asset.name}` : "Cấp tài sản theo mã",
		fields: [
			{
				fieldname: "asset",
				fieldtype: "Link",
				label: "Mã tài sản",
				options: "THG Asset",
				reqd: 1,
				default: asset?.name,
				read_only: asset ? 1 : 0,
				only_select: 1,
				description: asset ? frappe.utils.escape_html(asset.asset_name) : "",
				change: () => !asset && show_state(),
			},
			{
				fieldname: "employee",
				fieldtype: "Link",
				label: "Nhân viên",
				options: "Employee",
				reqd: 1,
				only_select: 1,
				description: "Tìm theo mã nhân viên hoặc tên.",
				get_query: () => ({ filters: { status: "Active" } }),
			},
			{
				fieldname: "issued_on",
				fieldtype: "Date",
				label: "Ngày cấp",
				reqd: 1,
				default: frappe.datetime.get_today(),
				max_date: frappe.datetime.now_date(true),
			},
			{ fieldname: "note", fieldtype: "Small Text", label: "Ghi chú" },
		],
		primary_action_label: "Cấp",
		primary_action: (values) => thg.assets.send(dialog, "issue_asset", values, on_done),
	});

	// Mã đang có người giữ vẫn hiện khi tìm, kèm tên người giữ, để Phòng Nhân sự biết vì sao chưa cấp được.
	async function show_state() {
		const code = dialog.get_value("asset");
		let text = "";
		if (code) {
			const { message: a } = await frappe.db.get_value("THG Asset", code, ["asset_name", "employee_name"]);
			if (dialog.get_value("asset") !== code) return;
			text = a?.employee_name
				? `${a.asset_name}. Đang do ${a.employee_name} giữ, cần thu hồi trước.`
				: a?.asset_name || "";
		}
		dialog.set_df_property("asset", "description", frappe.utils.escape_html(text));
	}

	dialog.show();
};

thg.assets.take_back = function (asset, on_done) {
	const dialog = new frappe.ui.Dialog({
		title: `Thu hồi ${asset.name}`,
		fields: [
			{
				fieldname: "holder",
				fieldtype: "Data",
				label: "Người đang giữ",
				read_only: 1,
				default: `${asset.employee_name} (${asset.employee})`,
				description: frappe.utils.escape_html(asset.asset_name),
			},
			{
				fieldname: "returned_on",
				fieldtype: "Date",
				label: "Ngày thu hồi",
				reqd: 1,
				default: frappe.datetime.get_today(),
				max_date: frappe.datetime.now_date(true),
			},
			{ fieldname: "note", fieldtype: "Small Text", label: "Ghi chú", description: "Tình trạng khi nhận lại." },
		],
		primary_action_label: "Thu hồi",
		primary_action: ({ returned_on, note }) =>
			thg.assets.send(dialog, "return_asset", { asset: asset.name, returned_on, note }, on_done),
	});
	dialog.show();
};

thg.assets.send = function (dialog, method, args, on_done) {
	return frappe.call({
		method: thg.assets.METHOD + method,
		args,
		btn: dialog.get_primary_btn(),
		callback: ({ message: r }) => {
			if (!r) return;
			dialog.hide();
			const who = frappe.utils.escape_html(r.employee_name);
			const code = frappe.utils.escape_html(r.asset);
			frappe.show_alert({
				message: method === "issue_asset" ? `Đã cấp ${code} cho ${who}` : `Đã thu hồi ${code} từ ${who}`,
				indicator: "green",
			});
			on_done && on_done();
		},
	});
};

frappe.listview_settings["THG Asset"] = {
	add_fields: ["asset_name", "status", "employee", "employee_name", "disabled"],
	// Tên bản ghi chính là mã tài sản, nên ẩn ô lọc và cột "ID" trùng lặp.
	hide_name_filter: true,
	hide_name_column: true,

	get_indicator: (doc) => {
		const color = { "Chưa cấp": "green", "Đã cấp": "blue", "Ngừng dùng": "gray" }[doc.status];
		return [doc.status, color, `status,=,${doc.status}`];
	},

	onload(listview) {
		thg.assets.listview = listview;
		if (frappe.model.can_write("THG Asset")) {
			listview.page.add_inner_button("Cấp theo mã", () => thg.assets.issue(null, () => listview.refresh()));
		}
	},

	button: {
		show: (doc) => !doc.disabled && frappe.model.can_write("THG Asset"),
		get_label: (doc) => (doc.employee ? "Thu hồi" : "Cấp"),
		get_description: (doc) => (doc.employee ? `Thu hồi ${doc.name}` : `Cấp ${doc.name}`),
		action: (doc) =>
			thg.assets[doc.employee ? "take_back" : "issue"](doc, () => thg.assets.listview.refresh()),
	},
};
